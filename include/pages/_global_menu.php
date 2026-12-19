<?php
			$optionsArray = array(
	'welcome' => array(
		'welcomePageSkip' => false,
		'welcomeItems' => array(
			'logo' => array(
				'menutItem' => false 
			),
			'menu' => array(
				'menutItem' => false 
			),
			'welcome_item' => array(
				'menutItem' => true,
				'group' => false,
				'linkType' => 0,
				'items' => null,
				'table' => 'sqlite_sequence',
				'page' => 'list' 
			),
			'welcome_item1' => array(
				'menutItem' => true,
				'group' => false,
				'linkType' => 0,
				'items' => null,
				'table' => 'concierge_qa_logs',
				'page' => 'list' 
			),
			'welcome_item2' => array(
				'menutItem' => true,
				'group' => false,
				'linkType' => 0,
				'items' => null,
				'table' => 'extension_features',
				'page' => 'list' 
			),
			'welcome_item3' => array(
				'menutItem' => true,
				'group' => false,
				'linkType' => 0,
				'items' => null,
				'table' => 'feature_categories',
				'page' => 'list' 
			),
			'welcome_item4' => array(
				'menutItem' => true,
				'group' => false,
				'linkType' => 0,
				'items' => null,
				'table' => 'portal_links',
				'page' => 'list' 
			),
			'welcome_item5' => array(
				'menutItem' => true,
				'group' => false,
				'linkType' => 0,
				'items' => null,
				'table' => 'sqlite_sequence1',
				'page' => 'list' 
			),
			'welcome_item6' => array(
				'menutItem' => true,
				'group' => false,
				'linkType' => 0,
				'items' => null,
				'table' => 'v_active_features_summary',
				'page' => 'list' 
			),
			'welcome_item7' => array(
				'menutItem' => true,
				'group' => false,
				'linkType' => 0,
				'items' => null,
				'table' => 'app_chat_logs',
				'page' => 'list' 
			),
			'welcome_item8' => array(
				'menutItem' => true,
				'group' => false,
				'linkType' => 0,
				'items' => null,
				'table' => 'crawled_jobs',
				'page' => 'list' 
			),
			'welcome_item9' => array(
				'menutItem' => true,
				'group' => false,
				'linkType' => 0,
				'items' => null,
				'table' => 'myhome_app_master',
				'page' => 'list' 
			),
			'welcome_item10' => array(
				'menutItem' => true,
				'group' => false,
				'linkType' => 0,
				'items' => null,
				'table' => 'sqlite_sequence2',
				'page' => 'list' 
			),
			'welcome_item11' => array(
				'menutItem' => true,
				'group' => false,
				'linkType' => 0,
				'items' => null,
				'table' => 'v_myhome_workspace',
				'page' => 'list' 
			),
			'welcome_item12' => array(
				'menutItem' => true,
				'group' => false,
				'linkType' => 0,
				'items' => null,
				'table' => 'sqlite_sequence3',
				'page' => 'list' 
			),
			'welcome_item13' => array(
				'menutItem' => true,
				'group' => false,
				'linkType' => 0,
				'items' => null,
				'table' => 'myhomechat',
				'page' => 'list' 
			) 
		) 
	),
	'fields' => array(
		'gridFields' => array( 
			 
		),
		'searchRequiredFields' => array( 
			 
		),
		'searchPanelFields' => array( 
			 
		),
		'fieldItems' => array(
			 
		) 
	),
	'layoutHelper' => array(
		'formItems' => array(
			'formItems' => array(
				'above-grid' => array( 
					 
				),
				'supertop' => array( 
					'logo',
					'menu' 
				),
				'grid' => array( 
					'welcome_item',
					'welcome_item1',
					'welcome_item2',
					'welcome_item3',
					'welcome_item4',
					'welcome_item5',
					'welcome_item6',
					'welcome_item7',
					'welcome_item8',
					'welcome_item9',
					'welcome_item10',
					'welcome_item11',
					'welcome_item12',
					'welcome_item13' 
				) 
			),
			'formXtTags' => array(
				'above-grid' => array( 
					 
				) 
			),
			'itemForms' => array(
				'logo' => 'supertop',
				'menu' => 'supertop',
				'welcome_item' => 'grid',
				'welcome_item1' => 'grid',
				'welcome_item2' => 'grid',
				'welcome_item3' => 'grid',
				'welcome_item4' => 'grid',
				'welcome_item5' => 'grid',
				'welcome_item6' => 'grid',
				'welcome_item7' => 'grid',
				'welcome_item8' => 'grid',
				'welcome_item9' => 'grid',
				'welcome_item10' => 'grid',
				'welcome_item11' => 'grid',
				'welcome_item12' => 'grid',
				'welcome_item13' => 'grid' 
			),
			'itemLocations' => array(
				 
			),
			'itemVisiblity' => array(
				'menu' => 3 
			) 
		),
		'itemsByType' => array(
			'logo' => array( 
				'logo' 
			),
			'menu' => array( 
				'menu' 
			),
			'welcome_item' => array( 
				'welcome_item',
				'welcome_item1',
				'welcome_item2',
				'welcome_item3',
				'welcome_item4',
				'welcome_item5',
				'welcome_item6',
				'welcome_item7',
				'welcome_item8',
				'welcome_item9',
				'welcome_item10',
				'welcome_item11',
				'welcome_item12',
				'welcome_item13' 
			) 
		),
		'cellMaps' => array(
			 
		) 
	),
	'page' => array(
		'verticalBar' => false,
		'labeledButtons' => array(
			'update_records' => array(
				 
			),
			'print_pages' => array(
				 
			),
			'register_activate_message' => array(
				 
			),
			'details_found' => array(
				 
			) 
		),
		'hasCustomButtons' => false,
		'customButtons' => array( 
			 
		),
		'codeSnippets' => array( 
			 
		),
		'clickHandlerSnippets' => array( 
			 
		),
		'hasNotifications' => false,
		'menus' => array( 
			array(
				'id' => 'main',
				'horizontal' => true 
			) 
		),
		'calcTotalsFor' => 1,
		'hasCharts' => false 
	),
	'events' => array(
		'maps' => array( 
			 
		),
		'mapsData' => array(
			 
		),
		'buttons' => array( 
			 
		) 
	) 
);
			$pageArray = array(
	'id' => 'menu',
	'type' => 'menu',
	'layoutId' => 'topbar',
	'disabled' => false,
	'default' => 0,
	'forms' => array(
		'above-grid' => array(
			'modelId' => 'empty-above-grid',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						 
					) 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'supertop' => array(
			'modelId' => 'menu-topbar-menu',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						),
						array(
							'cell' => 'c2' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						'logo',
						'menu' 
					) 
				),
				'c2' => array(
					'model' => 'c2',
					'items' => array( 
						 
					) 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'grid' => array(
			'modelId' => 'welcome',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						'welcome_item',
						'welcome_item1',
						'welcome_item2',
						'welcome_item3',
						'welcome_item4',
						'welcome_item5',
						'welcome_item6',
						'welcome_item7',
						'welcome_item8',
						'welcome_item9',
						'welcome_item10',
						'welcome_item11',
						'welcome_item12',
						'welcome_item13' 
					) 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		) 
	),
	'items' => array(
		'logo' => array(
			'type' => 'logo' 
		),
		'menu' => array(
			'type' => 'menu' 
		),
		'welcome_item' => array(
			'type' => 'welcome_item',
			'linkUrl' => '',
			'linkTable' => 'sqlite_sequence',
			'linkPage' => 'list',
			'linkText' => array(
				'table' => 'sqlite_sequence',
				'type' => 6 
			),
			'linkIcon' => array(
				'glyph' => 'leaf' 
			),
			'linkComments' => array(
				'text' => 'Sqlite Sequence description',
				'type' => 0 
			),
			'background' => '#b22222',
			'linkType' => 0 
		),
		'welcome_item1' => array(
			'type' => 'welcome_item',
			'linkUrl' => '',
			'linkTable' => 'concierge_qa_logs',
			'linkPage' => 'list',
			'linkText' => array(
				'table' => 'concierge_qa_logs',
				'type' => 6 
			),
			'linkIcon' => array(
				'glyph' => 'star' 
			),
			'linkComments' => array(
				'text' => 'Concierge Qa Logs description',
				'type' => 0 
			),
			'background' => '#b22222',
			'linkType' => 0 
		),
		'welcome_item2' => array(
			'type' => 'welcome_item',
			'linkUrl' => '',
			'linkTable' => 'extension_features',
			'linkPage' => 'list',
			'linkText' => array(
				'table' => 'extension_features',
				'type' => 6 
			),
			'linkIcon' => array(
				'glyph' => 'star' 
			),
			'linkComments' => array(
				'text' => 'Extension Features description',
				'type' => 0 
			),
			'background' => '#b22222',
			'linkType' => 0 
		),
		'welcome_item3' => array(
			'type' => 'welcome_item',
			'linkUrl' => '',
			'linkTable' => 'feature_categories',
			'linkPage' => 'list',
			'linkText' => array(
				'table' => 'feature_categories',
				'type' => 6 
			),
			'linkIcon' => array(
				'glyph' => 'headphones' 
			),
			'linkComments' => array(
				'text' => 'Feature Categories description',
				'type' => 0 
			),
			'background' => '#db7093',
			'linkType' => 0 
		),
		'welcome_item4' => array(
			'type' => 'welcome_item',
			'linkUrl' => '',
			'linkTable' => 'portal_links',
			'linkPage' => 'list',
			'linkText' => array(
				'table' => 'portal_links',
				'type' => 6 
			),
			'linkIcon' => array(
				'glyph' => 'headphones' 
			),
			'linkComments' => array(
				'text' => 'Portal Links description',
				'type' => 0 
			),
			'background' => '#6b8e23',
			'linkType' => 0 
		),
		'welcome_item5' => array(
			'type' => 'welcome_item',
			'linkUrl' => '',
			'linkTable' => 'sqlite_sequence1',
			'linkPage' => 'list',
			'linkText' => array(
				'table' => 'sqlite_sequence1',
				'type' => 6 
			),
			'linkIcon' => array(
				'glyph' => 'barcode' 
			),
			'background' => '#b22222',
			'linkType' => 0 
		),
		'welcome_item6' => array(
			'type' => 'welcome_item',
			'linkUrl' => '',
			'linkTable' => 'v_active_features_summary',
			'linkPage' => 'list',
			'linkText' => array(
				'table' => 'v_active_features_summary',
				'type' => 6 
			),
			'linkIcon' => array(
				'glyph' => 'camera' 
			),
			'background' => '#4682b4',
			'linkType' => 0 
		),
		'welcome_item7' => array(
			'type' => 'welcome_item',
			'linkUrl' => '',
			'linkTable' => 'app_chat_logs',
			'linkPage' => 'list',
			'linkText' => array(
				'table' => 'app_chat_logs',
				'type' => 6 
			),
			'linkIcon' => array(
				'glyph' => 'fire' 
			),
			'background' => '#db7093',
			'linkType' => 0 
		),
		'welcome_item8' => array(
			'type' => 'welcome_item',
			'linkUrl' => '',
			'linkTable' => 'crawled_jobs',
			'linkPage' => 'list',
			'linkText' => array(
				'table' => 'crawled_jobs',
				'type' => 6 
			),
			'linkIcon' => array(
				'glyph' => 'tree-conifer' 
			),
			'background' => '#7b68ee',
			'linkType' => 0 
		),
		'welcome_item9' => array(
			'type' => 'welcome_item',
			'linkUrl' => '',
			'linkTable' => 'myhome_app_master',
			'linkPage' => 'list',
			'linkText' => array(
				'table' => 'myhome_app_master',
				'type' => 6 
			),
			'background' => '#5f9ea0',
			'linkType' => 0 
		),
		'welcome_item10' => array(
			'type' => 'welcome_item',
			'linkUrl' => '',
			'linkTable' => 'sqlite_sequence2',
			'linkPage' => 'list',
			'linkText' => array(
				'table' => 'sqlite_sequence2',
				'type' => 6 
			),
			'background' => '#d2691e',
			'linkType' => 0 
		),
		'welcome_item11' => array(
			'type' => 'welcome_item',
			'linkUrl' => '',
			'linkTable' => 'v_myhome_workspace',
			'linkPage' => 'list',
			'linkText' => array(
				'table' => 'v_myhome_workspace',
				'type' => 6 
			),
			'background' => '#008b8b',
			'linkType' => 0 
		),
		'welcome_item12' => array(
			'type' => 'welcome_item',
			'linkUrl' => '',
			'linkTable' => 'sqlite_sequence3',
			'linkPage' => 'list',
			'linkText' => array(
				'table' => 'sqlite_sequence3',
				'type' => 6 
			),
			'background' => '#9acd32',
			'linkType' => 0 
		),
		'welcome_item13' => array(
			'type' => 'welcome_item',
			'linkUrl' => '',
			'linkTable' => 'myhomechat',
			'linkPage' => 'list',
			'linkText' => array(
				'table' => 'myhomechat',
				'type' => 6 
			),
			'background' => '#db7093',
			'linkType' => 0 
		) 
	),
	'version' => 13,
	'imageItem' => array(
		'type' => 'page_image' 
	),
	'imageBgColor' => '#f2f2f2',
	'controlsBgColor' => 'white',
	'imagePosition' => 'right',
	'welcomePageStay' => true,
	'listTotals' => 1,
	'title' => array(
		 
	) 
);
		?>